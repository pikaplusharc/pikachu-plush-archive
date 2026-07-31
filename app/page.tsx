import plushies from "../data/plushies.json";
import ArchiveGallery from "./components/ArchiveGallery";

export default function Home() {
  return <ArchiveGallery plushies={plushies} />;
}
