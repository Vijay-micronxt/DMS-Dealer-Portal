import { useQuery } from "@tanstack/react-query";
import { authedCall, authedUpload } from "@/lib/auth";

/** The document a PO is for: an enquiry, or a quotation waiting to be accepted. */
export type PoTarget = { inquiry: string } | { quotation: string };

/** What the portal knows about a PO: whether one is on file, under what name, and
 * whether this site requires one before an order. Nothing about how the PO was checked is sent to
 * a dealer -- that is for Pacific's staff. */
export type MyPo = {
  required: boolean;
  attached: boolean;
  fileName: string | null;
};

export function getMyPo(target: PoTarget): Promise<MyPo> {
  return authedCall(
    "quotation" in target
      ? "dms_erp.sales.dealer_portal_api.get_my_quotation_po"
      : "dms_erp.sales.dealer_portal_api.get_my_po",
    { method: "GET", params: target },
  );
}

export function attachMyPo(target: PoTarget, file: File): Promise<MyPo> {
  return authedUpload(
    "quotation" in target
      ? "dms_erp.sales.dealer_portal_api.attach_quotation_po"
      : "dms_erp.sales.dealer_portal_api.attach_po",
    file,
    target,
  );
}

export const myPoKey = (target: PoTarget) => ["my-po", target] as const;

/** Null until there is a document to ask about. */
export function useMyPo(target: PoTarget | null) {
  return useQuery({
    queryKey: ["my-po", target],
    queryFn: () => getMyPo(target as PoTarget),
    enabled: !!target,
  });
}

/** True when the Create order button must wait: the site requires a PO and none is on file yet.
 * While the state is still loading it does not block -- the server enforces the rule either way. */
export function poIsMissing(po: MyPo | undefined): boolean {
  return !!po && po.required && !po.attached;
}
