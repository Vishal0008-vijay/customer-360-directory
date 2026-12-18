import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { Cell, DataTable, Screen, SearchBar, Section } from "../components/ui";
import { recordId, useScreenRows } from "../lib/api";

// Business partners — list screen for Business Partners (BusinessPartners via MyBTP AI)
export default function BusinessPartners() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const { rows, total, hasMore, loading, error, reload, loadMore } = useScreenRows("scr_fa6de2457404", {}, search);

  return (
    <Screen title={"Business partners"} description={"Search business partners by number or name and filter by category or blocked status."}>
      <Section title={"Main"}>
        <Cell span={12}><SearchBar value={search} onChange={setSearch} placeholder={"Search business partners…"} /></Cell>
        <Cell span={12}><DataTable title={"Business partners"} columns={[{ name: "BusinessPartner", label: "Business Partner", type: "string" }, { name: "BusinessPartnerFullName", label: "Business Partner Full Name", type: "string" }, { name: "BusinessPartnerCategory", label: "Business Partner Category", type: "string" }, { name: "CreationDate", label: "Creation Date", type: "date" }, { name: "BusinessPartnerIsBlocked", label: "Business Partner Is Blocked", type: "boolean" }]} card={{"title":"BusinessPartner","subtitle":["BusinessPartnerFullName","BusinessPartnerCategory"],"badge":"BusinessPartnerIsBlocked","meta":"CreationDate"}} rows={rows} total={total} loading={loading} error={error} hasMore={hasMore} onLoadMore={loadMore} emptyText={"No business partners match your search."} onRowClick={(row) => navigate("/business-partner/" + recordId("BusinessPartners", row))} /></Cell>
      </Section>
    </Screen>
  );
}
