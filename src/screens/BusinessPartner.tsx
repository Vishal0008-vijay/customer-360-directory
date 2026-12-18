import { useNavigate, useParams } from "react-router-dom";

import { ActionButton, Cell, FieldView, ObjectHeader, Screen, Section, StateMessage } from "../components/ui";
import { paramsFrom, useEntityRecord } from "../lib/api";

// Business partner — record screen for Business Partners (BusinessPartners via MyBTP AI)
export default function BusinessPartner() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { record, loading, error, reload } = useEntityRecord("BusinessPartners", id);

  return (
    <Screen title={"Business partner"} description={"See a business partner's main details and open its addresses."}>
      <StateMessage loading={loading} error={error} />
      <Section title={"Main"}>
        <Cell span={12}><ObjectHeader title={String(record?.["BusinessPartner"] ?? "")} subtitle={"Business Partners"} /></Cell>
        <Cell span={6}><FieldView label={"Business Partner Full Name"} value={record?.["BusinessPartnerFullName"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Business Partner"} value={record?.["BusinessPartner"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Business Partner Category"} value={record?.["BusinessPartnerCategory"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Business Partner Grouping"} value={record?.["BusinessPartnerGrouping"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Business Partner Is Blocked"} value={record?.["BusinessPartnerIsBlocked"]} type={"boolean"} /></Cell>
        <Cell span={6}><FieldView label={"Search Term1"} value={record?.["SearchTerm1"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Customer"} value={record?.["Customer"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Supplier"} value={record?.["Supplier"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Creation Date"} value={record?.["CreationDate"]} type={"date"} /></Cell>
        <Cell span={6}><FieldView label={"Created By User"} value={record?.["CreatedByUser"]} type={"string"} /></Cell>
        <Cell span={6}><FieldView label={"Last Change Date"} value={record?.["LastChangeDate"]} type={"date"} /></Cell>
        <Cell span={6}><FieldView label={"Last Changed By User"} value={record?.["LastChangedByUser"]} type={"string"} /></Cell>
        <Cell span={4}><ActionButton variant="default" onClick={() => navigate("/addresses" + paramsFrom(record, ["BusinessPartner"]))}>{"Addresses"}</ActionButton></Cell>
      </Section>
    </Screen>
  );
}
