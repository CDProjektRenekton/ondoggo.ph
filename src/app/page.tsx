import { HomeStage } from "@/components/home/HomeStage";
import { InTheBox } from "@/components/home/InTheBox";
import { Flavors } from "@/components/home/Flavors";
import { FieldNotes } from "@/components/home/FieldNotes";

export default function Home() {
  return (
    <>
      <HomeStage />
      <InTheBox />
      <Flavors />
      <FieldNotes />
    </>
  );
}
