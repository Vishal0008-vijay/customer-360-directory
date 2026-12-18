import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { Cell, DataTable, Screen, Section } from "../components/ui";
import { useScreenRows } from "../lib/api";

// Addresses — list screen for Business Partner Addresses (BusinessPartnerAddresses via MyBTP AI)
export default function Addresses() {
  const [searchParams] = useSearchParams();
  const params = useMemo(() => ({ "BusinessPartner": searchParams.get("BusinessPartner") || "" }), [searchParams]);
  const [search, setSearch] = useState("");
  const { rows, total, hasMore, loading, error, reload, loadMore } = useScreenRows("scr_a313a4b2aa1e", params, search);

  return (
    <Screen title={"Addresses"} description={"See the addresses of one business partner."}>
      <Section title={"Main"}>
        <Cell span={12}><DataTable title={"Addresses"} columns={[{ name: "StreetName", label: "Street Name", type: "string" }, { name: "CityName", label: "City Name", type: "string" }, { name: "PostalCode", label: "Postal Code", type: "string" }, { name: "Region", label: "Region", type: "string" }, { name: "Country", label: "Country", type: "string" }]} card={{"title":"StreetName","subtitle":["CityName","PostalCode"],"badge":null,"meta":null}} rows={rows} total={total} loading={loading} error={error} hasMore={hasMore} onLoadMore={loadMore} emptyText={"This business partner has no address on file."} /></Cell>
      </Section>
    </Screen>
  );
}
