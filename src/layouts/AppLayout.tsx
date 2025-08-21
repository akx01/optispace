import { Outlet } from "react-router-dom";
import Header from "../components/Header";

export default function AppLayout() {
  return (
    <div>
      <Header />
      <div className="container page">
        <Outlet />
      </div>
    </div>
  );
}
