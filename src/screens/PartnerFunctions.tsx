import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { Cell, DataTable, Screen, Section } from "../components/ui";
import { useScreenRows } from "../lib/api";

// Partner functions — list screen for Customer Sales Partner Functions (CustomerSalesPartnerFunctions via MyBTP AI)
export default function PartnerFunctions() {
  const [searchParams] = useSearchParams();
  const params = useMemo(() => ({ "Customer": searchParams.get("Customer") || "" }), [searchParams]);
  const [search, setSearch] = useState("");
  const { rows, total, hasMore, loading, error, reload, loadMore } = useScreenRows("scr_efa41091b407", params, search);

  return (
    <Screen title={"Partner functions"} description={"See the customer's sold-to, ship-to, bill-to and payer partners per sales area."}>
      <Section title={"Main"}>
        <Cell span={12}><DataTable title={"Partner functions"} columns={[{ name: "PartnerFunction", label: "Partner Function", type: "string" }, { name: "BPCustomerNumber", label: "BP Customer Number", type: "string" }, { name: "SalesOrganization", label: "Sales Organization", type: "string" }, { name: "DistributionChannel", label: "Distribution Channel", type: "string" }, { name: "Division", label: "Division", type: "string" }, { name: "DefaultPartner", label: "Default Partner", type: "boolean" }]} card={{"title":"PartnerFunction","subtitle":["BPCustomerNumber","SalesOrganization"],"badge":null,"meta":null}} rows={rows} total={total} loading={loading} error={error} hasMore={hasMore} onLoadMore={loadMore} emptyText={"No partner functions are set up for this customer."} /></Cell>
      </Section>
    </Screen>
  );
}
