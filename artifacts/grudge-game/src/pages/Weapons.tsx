import { Swords, Shield, FlaskConical } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FeedVerificationFooter } from "@/components/catalog/catalogShared";
import { WeaponsCatalogTab } from "@/components/catalog/WeaponsCatalogTab";
import { ArmorCatalogTab } from "@/components/catalog/ArmorCatalogTab";
import { ConsumablesCatalogTab } from "@/components/catalog/ConsumablesCatalogTab";
import {
  useGrudgeMasterWeapons,
  useGrudgeWeaponSkills,
  useGrudgeWeapons,
  useGrudgeArmor,
  useGrudgeItems,
  useGrudgeSpellRecipes,
} from "@/lib/grudge-api";

export default function Weapons() {
  const masterQ = useGrudgeMasterWeapons();
  const skillsQ = useGrudgeWeaponSkills();
  const weaponsQ = useGrudgeWeapons();
  const armorQ = useGrudgeArmor();
  const itemsQ = useGrudgeItems();
  const spellsQ = useGrudgeSpellRecipes();

  const consumableCount = itemsQ.data?.items.filter((i) => i.type === "consumable").length;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header>
        <h1 className="text-4xl font-serif font-bold text-foreground">
          Arsenal &amp; Equipment
        </h1>
        <p className="text-muted-foreground mt-2 max-w-3xl">
          Canonical production catalog — named weapons with tier ladders and authored skills,
          live hotbar matrices, weapon mastery trees, armour passives/procs, and consumables.
          All data pulled from live API feeds for verification and in-app use.
        </p>
      </header>

      <Tabs defaultValue="weapons" className="w-full">
        <TabsList className="h-auto flex-wrap gap-1">
          <TabsTrigger value="weapons" className="gap-2">
            <Swords className="h-4 w-4" />
            Weapons
          </TabsTrigger>
          <TabsTrigger value="armor" className="gap-2">
            <Shield className="h-4 w-4" />
            Armor
          </TabsTrigger>
          <TabsTrigger value="consumables" className="gap-2">
            <FlaskConical className="h-4 w-4" />
            Consumables
          </TabsTrigger>
        </TabsList>

        <TabsContent value="weapons" className="mt-6">
          <WeaponsCatalogTab />
        </TabsContent>

        <TabsContent value="armor" className="mt-6">
          <ArmorCatalogTab />
        </TabsContent>

        <TabsContent value="consumables" className="mt-6">
          <ConsumablesCatalogTab />
        </TabsContent>
      </Tabs>

      <FeedVerificationFooter
        feeds={[
          {
            label: "master-weapons",
            version: masterQ.data?.version,
            generated: masterQ.data?.generated,
            count: masterQ.data?.total ?? masterQ.data?.items.length,
            countLabel: "weapons",
          },
          {
            label: "weaponSkills",
            version: skillsQ.data?.version,
            generated: skillsQ.data?.generated,
            count: skillsQ.data?.totalSkills,
            countLabel: "skills",
          },
          {
            label: "weapons.json",
            version: weaponsQ.data?.version,
            generated: weaponsQ.data?.updated,
            count: weaponsQ.data?.total,
            countLabel: "base items",
          },
          {
            label: "armor",
            version: armorQ.data?.version,
            generated: armorQ.data?.updated,
            count: armorQ.data?.total,
            countLabel: "pieces",
          },
          {
            label: "master-items",
            version: itemsQ.data?.version,
            generated: itemsQ.data?.generated,
            count: consumableCount,
            countLabel: "consumables",
          },
          {
            label: "spellRecipes",
            version: spellsQ.data?.version,
            generated: spellsQ.data?.generated,
            count: spellsQ.data?.totalRecipes,
            countLabel: "recipes",
          },
        ]}
      />
    </div>
  );
}