import { formatBoxQty } from "@/lib/stock-format";
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge, toneForStatus } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner, ErrorState } from "@/components/ui/spinner";
import { ClickableThumbnail } from "@/components/ui/image-gallery";
import { formatCurrency, formatDate } from "@/lib/utils";
import { cancelMyOrder, getMyOrder } from "@/api/orders";
import { orderStageLabel } from "@/lib/order-stage";
import { ApiError } from "@/lib/erp-client";
import { usePermissions } from "@/hooks/use-permissions";
import { NoAccess } from "@/components/NoAccess";
import { HoldBanner } from "@/components/order-hold";

export const Route = createFileRoute("/orders/$id")({
  component: OrderDetailPage,
});

// Stages where a cancel attempt can never succeed — hide the button rather than
// let the dealer hit an error that's always the same, every time, for this order.
const CANCEL_HIDDEN_STAGES = new Set([
  "Delivered",
  "Cancelled",
  "Draft",
  "Dispatched",
]);

function OrderDetailPage() {
  const { id } = Route.useParams();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = React.useState(false);
  const [cancelError, setCancelError] = React.useState<string | null>(null);
  const [pendingApprovalNotice, setPendingApprovalNotice] = React.useState<
    string | null
  >(null);

  const { can } = usePermissions();
  const showPrice = can("see_price");
  const query = useQuery({
    queryKey: ["order", id],
    queryFn: () => getMyOrder(id),
    enabled: can("view_orders"),
  });

  // ISS-2026-00634: within the first 24 hours of placing the order, cancelling is
  // immediate. Past that window the backend queues it as a Pending Approval
  // Request for Management instead of refusing it outright — `cancelled` on the
  // result tells us which happened, since both are a successful mutation, not an
  // error. The backend is the source of truth for the 24-hour cutoff, not a
  // client-side clock.
  const cancelMutation = useMutation({
    mutationFn: () => cancelMyOrder(id),
    onSuccess: (result) => {
      setConfirming(false);
      if (result.cancelled) {
        queryClient.invalidateQueries({ queryKey: ["order", id] });
        queryClient.invalidateQueries({ queryKey: ["my-orders"] });
      } else {
        setPendingApprovalNotice(
          "This order was placed more than 24 hours ago, so your cancellation request has been sent to your Pacific representative for approval. We'll update the order once they decide.",
        );
      }
    },
    onError: (err) => {
      setConfirming(false);
      setCancelError(
        err instanceof ApiError ? err.message : "Could not cancel this order.",
      );
    },
  });

  if (!can("view_orders")) return <NoAccess what="view sales orders" />;

  if (query.isLoading) {
    return (
      <AppShell>
        <Spinner />
      </AppShell>
    );
  }

  if (query.isError || !query.data) {
    return (
      <AppShell>
        <ErrorState
          message="Couldn't load this order."
          onRetry={() => query.refetch()}
        />
      </AppShell>
    );
  }

  const order = query.data;

  return (
    <AppShell>
      <div className="space-y-4">
        <Link
          to="/orders"
          className="inline-flex items-center gap-1 text-sm text-zinc-500"
        >
          <ChevronLeft className="h-4 w-4" /> Back to orders
        </Link>

        <HoldBanner hold={order.hold} />

        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-lg font-semibold text-zinc-900">
                  {order.number}
                </h1>
                <p className="text-sm text-zinc-500">
                  {formatDate(order.date)}
                </p>
              </div>
              <Badge tone={toneForStatus(order.stage)}>
                {orderStageLabel(order.stage)}
              </Badge>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              {order.customerPo && (
                <div>
                  <dt className="text-zinc-400">PO number</dt>
                  <dd className="text-zinc-900">{order.customerPo}</dd>
                </div>
              )}
              <div>
                <dt className="text-zinc-400">Expected dispatch</dt>
                <dd className="text-zinc-900">
                  {formatDate(order.expectedDispatch)}
                </dd>
              </div>
              {order.vehicle && (
                <div>
                  <dt className="text-zinc-400">Vehicle</dt>
                  <dd className="text-zinc-900">{order.vehicle}</dd>
                </div>
              )}
            </dl>

            {order.stage === "Draft" && (
              <p className="border-t border-zinc-200 pt-3 text-sm text-amber-700">
                Your order has been sent to Pacific. They will check it and the
                PO you attached, then confirm it — you will see it here move to
                Confirmed.
              </p>
            )}

            {pendingApprovalNotice && (
              <p className="border-t border-zinc-200 pt-3 text-sm text-amber-700">
                {pendingApprovalNotice}
              </p>
            )}

            {!CANCEL_HIDDEN_STAGES.has(order.stage) &&
              !pendingApprovalNotice && (
                <div className="border-t border-zinc-200 pt-3">
                  {cancelError && (
                    <p className="mb-2 text-sm text-red-600">{cancelError}</p>
                  )}
                  {confirming ? (
                    <div className="space-y-2">
                      <p className="text-sm text-zinc-600">
                        Cancel this order? This can only be undone by your
                        Pacific representative.
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="danger"
                          size="sm"
                          className="w-auto"
                          loading={cancelMutation.isPending}
                          onClick={() => cancelMutation.mutate()}
                        >
                          Yes, cancel
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-auto"
                          disabled={cancelMutation.isPending}
                          onClick={() => setConfirming(false)}
                        >
                          Back
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-auto"
                      onClick={() => {
                        setCancelError(null);
                        setConfirming(true);
                      }}
                    >
                      Cancel order
                    </Button>
                  )}
                </div>
              )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2">
            <h2 className="text-sm font-semibold text-zinc-900">Items</h2>
            <div className="divide-y divide-zinc-100">
              {order.lines.map((line, i) => (
                <div
                  key={i}
                  className="flex items-start justify-between gap-3 py-2 text-sm"
                >
                  {/* Client request, 12 Nov 2026 -- same tap-to-zoom treatment the
                      enquiry/catalog screens already have. Absent on a backend that
                      predates this (images optional on OrderLine) -- renders nothing
                      tappable then, same as ClickableThumbnail already does for an
                      item with no real images. */}
                  <ClickableThumbnail
                    images={line.images ?? []}
                    className="h-11 w-11"
                    alt={line.itemName || line.itemCode}
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/catalog/$item"
                      params={{ item: line.itemCode }}
                      className="block truncate text-zinc-900 underline-offset-2 hover:underline"
                    >
                      {line.itemName || line.itemCode}
                    </Link>
                    <p className="text-xs text-zinc-500">
                      {formatBoxQty(line.qty, line.piecesPerBox)}
                      {/* ISS-2026-00712 -- shown so a dealer who picked a specific
                          batch can see it stuck through to the order. */}
                      {line.preferredBatchNo && (
                        <> · Batch {line.preferredBatchNo}</>
                      )}
                      {/* ISS-2026-00710 -- only shown once a line has actually been
                          split across more than one invoice. */}
                      {(line.qtyInvoiced ?? 0) > 0 &&
                        (line.qtyPending ?? 0) > 0 && (
                          <span className="text-amber-700">
                            {" "}
                            ·{" "}
                            {formatBoxQty(
                              line.qtyInvoiced,
                              line.piecesPerBox,
                            )}{" "}
                            invoiced,{" "}
                            {formatBoxQty(line.qtyPending, line.piecesPerBox)}{" "}
                            pending
                          </span>
                        )}
                    </p>
                  </div>
                  {showPrice && (
                    <p className="font-medium text-zinc-900">
                      {formatCurrency(line.amount ?? line.rate * line.qty)}
                    </p>
                  )}
                </div>
              ))}
            </div>
            {showPrice && (
              <dl className="space-y-1.5 border-t border-zinc-200 pt-2 text-sm">
                {order.netTotal !== undefined && (
                  <div className="flex justify-between text-zinc-600">
                    <dt>Items total</dt>
                    <dd className="tabular-nums text-zinc-900">
                      {formatCurrency(order.netTotal)}
                    </dd>
                  </div>
                )}
                {(order.taxes ?? []).map((t, i) => (
                  <div
                    key={`${t.description}-${i}`}
                    className="flex justify-between text-zinc-600"
                  >
                    <dt>
                      {t.description}
                      {t.rate ? ` (${t.rate}%)` : ""}
                    </dt>
                    <dd className="tabular-nums text-zinc-900">
                      {formatCurrency(t.amount)}
                    </dd>
                  </div>
                ))}
                <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-semibold text-zinc-900">
                  <dt>Total</dt>
                  <dd className="tabular-nums">
                    {formatCurrency(order.total)}
                  </dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>

        {/* ISS-2026-00710 -- read-only here: Pacific raises invoices, dealers see
            them. billingStatus/invoices are both absent on a backend that predates
            partial invoicing, so this card simply doesn't render then. */}
        {order.invoices && order.invoices.length > 0 && (
          <Card>
            <CardContent className="space-y-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
                Invoices
                {order.billingStatus === "Partly Billed" && (
                  <Badge tone="warning">Partly billed</Badge>
                )}
              </h2>
              <div className="divide-y divide-zinc-100">
                {order.invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between py-2 text-sm"
                  >
                    <div>
                      <p className="text-zinc-900">{inv.id}</p>
                      <p className="text-xs text-zinc-500">
                        {formatDate(inv.date)} · {inv.status}
                      </p>
                    </div>
                    {showPrice && (
                      <p className="font-medium text-zinc-900">
                        {formatCurrency(inv.grandTotal)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="space-y-2">
            <h2 className="text-sm font-semibold text-zinc-900">
              Delivery status
            </h2>
            <ol className="space-y-3">
              {order.history.map((event, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-zinc-900" />
                  <div>
                    <p className="font-medium text-zinc-900">{event.stage}</p>
                    <p className="text-xs text-zinc-500">
                      {formatDate(event.at)}
                    </p>
                    {event.note && (
                      <p className="text-xs text-zinc-500">{event.note}</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
