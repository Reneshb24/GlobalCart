export type LoyaltyTier = "STANDARD" | "SILVER" | "GOLD" | "PLATINUM";

export function computeLoyaltyTier(pointsBalance: number): LoyaltyTier {
  if (pointsBalance >= 5000) return "PLATINUM";
  if (pointsBalance >= 2000) return "GOLD";
  if (pointsBalance >= 500) return "SILVER";
  return "STANDARD";
}

export function calculateEarnedPoints(orderTotal: number): number {
  if (!Number.isFinite(orderTotal) || orderTotal <= 0) return 0;
  return Math.max(10, Math.floor(orderTotal * 5));
}

export function calculateRefundPointsToReverse(params: {
  totalEarned: number;
  alreadyReversed: number;
  refundAmount: number;
  orderTotal: number;
  isFullRefund: boolean;
}): number {
  const remainingEarned = Math.max(0, params.totalEarned - params.alreadyReversed);
  if (remainingEarned <= 0) return 0;

  if (params.isFullRefund || params.orderTotal <= 0) {
    return remainingEarned;
  }

  const ratio = Math.min(1, Math.max(0, params.refundAmount / params.orderTotal));
  return Math.min(remainingEarned, Math.round(params.totalEarned * ratio));
}

export async function reverseLoyaltyPointsForRefund(
  tx: any,
  params: {
    userId: string;
    orderId: string;
    orderNumber: string;
    returnNumber: string;
    refundAmount: number;
    orderTotal: number;
    isFullRefund: boolean;
  }
): Promise<{ pointsSubtracted: number; newBalance: number; newTier: LoyaltyTier }> {
  const account = await tx.loyaltyAccount.findUnique({
    where: { userId: params.userId }
  });

  if (!account) {
    return { pointsSubtracted: 0, newBalance: 0, newTier: "STANDARD" };
  }

  const orderTxs = await tx.loyaltyTransaction.findMany({
    where: {
      userId: params.userId,
      orderId: params.orderId
    }
  });

  const totalEarned = orderTxs
    .filter((t: any) => t.type === "EARNED" && t.points > 0)
    .reduce((sum: number, t: any) => sum + t.points, 0);

  const alreadyReversed = orderTxs
    .filter((t: any) => t.type === "ADJUSTED" && t.points < 0)
    .reduce((sum: number, t: any) => sum + Math.abs(t.points), 0);

  const pointsToReverse = calculateRefundPointsToReverse({
    totalEarned,
    alreadyReversed,
    refundAmount: params.refundAmount,
    orderTotal: params.orderTotal,
    isFullRefund: params.isFullRefund
  });

  const actualSubtracted = Math.min(account.pointsBalance, pointsToReverse);
  const newBalance = Math.max(0, account.pointsBalance - actualSubtracted);
  const newTier = computeLoyaltyTier(newBalance);

  if (actualSubtracted > 0) {
    await tx.loyaltyAccount.update({
      where: { id: account.id },
      data: {
        pointsBalance: newBalance,
        tier: newTier
      }
    });

    await tx.loyaltyTransaction.create({
      data: {
        userId: params.userId,
        accountId: account.id,
        type: "ADJUSTED",
        points: -actualSubtracted,
        description: `Reversed ${actualSubtracted} SuperCoins due to refund on Order #${params.orderNumber} (Return #${params.returnNumber})`,
        orderId: params.orderId
      }
    });
  }

  return {
    pointsSubtracted: actualSubtracted,
    newBalance,
    newTier
  };
}
