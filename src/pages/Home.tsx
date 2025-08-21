import HomeTiles from "./_homeTiles";
import HomeDashboard from "../sections/HomeDashboard";

export default function Home(){
  return (
    <div style={{ display:"grid", gap:14 }}>
      <HomeTiles />
      <HomeDashboard />
    </div>
  );
}
