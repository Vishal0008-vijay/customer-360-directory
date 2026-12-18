import { useNavigate } from "react-router-dom";

import { Users } from "lucide-react";
import { Cell, ChartCard, CountTile, LinkCard, Screen, Section } from "../components/ui";

// Overview — workflow menu
export default function Overview() {
  const navigate = useNavigate();

  return (
    <Screen title={"Overview"} description={"See how many business partners and customers there are and open each list."}>
      <Section title={"Today"}>
        <Cell span={4} phone={6}><CountTile label={"Business partners"} screenId={"scr_fa6de2457404"} icon={Users} onClick={() => navigate("/business-partners")} /></Cell>
        <Cell span={4} phone={6}><CountTile label={"Customers"} screenId={"scr_71da565b4914"} icon={Users} onClick={() => navigate("/customers")} /></Cell>
      </Section>
      <Section title={"Overview"}>
        <Cell span={6}><ChartCard title={"Business partners by category"} chartId={"cmp_e01dab9ce656"} /></Cell>
      </Section>
      <Section title={"Workflows"}>
        <Cell span={4}><LinkCard title={"Business partners"} description={"Search business partners by number or name and filter by category or blocked status."} icon={Users} onClick={() => navigate("/business-partners")} /></Cell>
        <Cell span={4}><LinkCard title={"Customers"} description={"Search customers by number or name."} icon={Users} onClick={() => navigate("/customers")} /></Cell>
      </Section>
    </Screen>
  );
}
