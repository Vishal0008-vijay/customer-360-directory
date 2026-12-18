import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { Cell, DataTable, Screen, Section } from "../components/ui";
import { useScreenRows } from "../lib/api";

// Sales areas — list screen for Customer Sales Areas (CustomerSalesAreas via MyBTP AI)
export default function SalesAreas() {
  const [searchParams] = useSearchParams();
  const params = useMemo(() => ({ "Customer": searchParams.get("Customer") || "" }), [searchParams]);
  const [search, setSearch] = useState("");
  const { rows, total, hasMore, loading, error, reload, loadMore } = useScreenRows("scr_ec460456ad7e", params, search);

  return (
    <Screen title={"Sales areas"} description={"See which sales organizations, distribution channels and divisions a customer is set up in."}>
      <Section title={"Main"}>
        <Cell span={12}><DataTable title={"Sales areas"} columns={[{ name: "SalesOrganization", label: "Sales Organization", type: "string" }, { name: "DistributionChannel", label: "Distribution Channel", type: "string" }, { name: "Division", label: "Division", type: "string" }, { name: "Currency", label: "Currency", type: "string" }, { name: "CustomerPaymentTerms", label: "Customer Payment Terms", type: "string" }, { name: "IncotermsClassification", label: "Incoterms Classification", type: "string" }, { name: "SupplyingPlant", label: "Supplying Plant", type: "string" }]} card={{"title":"SalesOrganization","subtitle":["DistributionChannel","Division"],"badge":null,"meta":null}} rows={rows} total={total} loading={loading} error={error} hasMore={hasMore} onLoadMore={loadMore} emptyText={"This customer has no sales area yet."} /></Cell>
      </Section>
    </Screen>
  );
}
