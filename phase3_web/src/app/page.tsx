import menuData from "@/data/menu_ssot.json";
import { HomeExperience } from "@/components/HomeExperience";
import type { MenuItem } from "@/types";

export default function HomePage() {
  const menuItems = menuData as MenuItem[];
  return <HomeExperience menuItems={menuItems} />;
}
