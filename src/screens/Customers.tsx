import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { Cell, DataTable, Screen, SearchBar, Section } from "../components/ui";
import { recordId, useScreenRows } from "../lib/api";

// Customers — list screen for Customers (Customers via MyBTP AI)
export default function Customers() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const { rows, total, hasMore, loading, error, reload, loadMore } = useScreenRows("scr_71da565b4914", {}, search);

  return (
    <Screen title={"Customers"} description={"Search customers by number or name."}>
      <Section title={"Main"}>
        <Cell span={12}><SearchBar value={search} onChange={setSearch} placeholder={"Search customers…"} /></Cell>
        <Cell span={12}><DataTable title={"Customers"} columns={[{ name: "Customer", label: "Customer", type: "string" }, { name: "CustomerName", label: "Customer Name", type: "string" }, { name: "CustomerAccountGroup", label: "Customer Account Group", type: "string" }, { name: "CreationDate", label: "Creation Date", type: "date" }, { name: "PostingIsBlocked", label: "Posting Is Blocked", type: "boolean" }]} card={{"title":"Customer","subtitle":["CustomerName","CustomerAccountGroup"],"badge":"PostingIsBlocked","meta":"CreationDate"}} rows={rows} total={total} loading={loading} error={error} hasMore={hasMore} onLoadMore={loadMore} emptyText={"No customers match your search."} onRowClick={(row) => navigate("/customer/" + recordId("Customers", row))} /></Cell>
      </Section>
    </Screen>
  );
}
