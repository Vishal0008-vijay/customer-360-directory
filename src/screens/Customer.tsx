import { useNavigate, useParams } from "react-router-dom";

import { ActionButton, Cell, FieldView, ObjectHeader, Screen, Section, StateMessage } from "../components/ui";
import { paramsFrom, useEntityRecord } from "../lib/api";

// Customer — record screen for Customers (Customers via MyBTP AI)
export default function Customer() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { record, loading, error, reload } = useEntityRecord("Customers", id);

  return (
    <Screen title={"Customer"} description={"See a customer's details and open its sales areas and partner functions."}>
      <StateMessage loading={loading} error={error} />
      <Section title={"Main"}>
        <Cell span={12}><ObjectHeader title={String(record?.["Customer"] ?? "")} subtitle={"Customers"} /></Cell>
        <Cell span={6}><FieldView label={"Customer Name"} value={record?.["CustomerName"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Customer"} value={record?.["Customer"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Customer Full Name"} value={record?.["CustomerFullName"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Customer Account Group"} value={record?.["CustomerAccountGroup"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Posting Is Blocked"} value={record?.["PostingIsBlocked"]} type={"boolean"} /></Cell>
        <Cell span={6}><FieldView label={"Deletion Indicator"} value={record?.["DeletionIndicator"]} type={"boolean"} /></Cell>
        <Cell span={6}><FieldView label={"Supplier"} value={record?.["Supplier"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Creation Date"} value={record?.["CreationDate"]} type={"date"} /></Cell>
        <Cell span={6}><FieldView label={"Created By User"} value={record?.["CreatedByUser"]} type={"string"} /></Cell>
        <Cell span={4}><ActionButton variant="default" onClick={() => navigate("/sales-areas" + paramsFrom(record, ["Customer"]))}>{"Sales areas"}</ActionButton></Cell>
        <Cell span={4}><ActionButton variant="default" onClick={() => navigate("/partner-functions" + paramsFrom(record, ["Customer"]))}>{"Partner functions"}</ActionButton></Cell>
      </Section>
    </Screen>
  );
}
