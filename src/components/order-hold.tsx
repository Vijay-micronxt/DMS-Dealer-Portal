import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import type { OrderHold } from "@/api/types";

/** How many days the dealer has left, in words. Never negative: once the shown hold has run out the
 * dealer is simply told to confirm with Pacific, because the stock may well still be held (the number
 * here is a nudge, not the real release date). */
function daysText(hold: OrderHold): string {
  if (hold.daysLeft > 1) return `${hold.daysLeft} days left`;
  if (hold.daysLeft === 1) return "1 day left";
  if (hold.daysLeft === 0) return "ends today";
  return "hold period over";
}

/** A small badge for the orders list -- only once the reminder is due, so a fresh order stays quiet. */
export function HoldBadge({ hold }: { hold?: OrderHold | null | undefined }) {
  if (!hold?.reminder) return null;
  return <Badge tone="warning">Hold {daysText(hold)}</Badge>;
}

/** The banner on an order: when the hold ends, and a reminder to follow up once it is close. */
export function HoldBanner({ hold }: { hold?: OrderHold | null | undefined }) {
  if (!hold) return null;
  return (
    <div
      className={
        hold.reminder
          ? "rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          : "rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700"
      }
    >
      <p>
        Your stock is on hold until{" "}
        <strong>{formatDate(hold.holdUntil)}</strong> ({daysText(hold)}).
      </p>
      {hold.reminder && (
        <p className="mt-1 text-xs">
          Please confirm your dispatch details with your Pacific representative
          so the hold is not released.
        </p>
      )}
    </div>
  );
}
