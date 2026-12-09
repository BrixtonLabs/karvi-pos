import { MenuList, Screen, ScreenHeader, Section } from "@/components/ui";

import { AppFooter } from "./components/app-footer";
import { BusinessProfileCard } from "./components/business-profile-card";
import { ACCOUNT_MENU, BUSINESS_MENU } from "./more-data";

export function MoreScreen() {
  return (
    <Screen header={<ScreenHeader title="More" subtitle="Manage the rest of your business" />}>
      <BusinessProfileCard />
      <Section title="Business">
        <MenuList items={BUSINESS_MENU} />
      </Section>
      <Section title="Account">
        <MenuList items={ACCOUNT_MENU} />
      </Section>
      <AppFooter />
    </Screen>
  );
}
