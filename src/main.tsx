import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import "./styles.css";
import AppLayout from "./layouts/AppLayout";
import Home from "./pages/Home";
import Rooms from "./pages/Rooms";
import Sensors from "./pages/Sensors";
import History from "./pages/History";
import Service from "./pages/Service";
import Settings from "./pages/Settings";
import ErrorBoundary from "./components/ErrorBoundary";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: "rooms", element: <Rooms /> },
      { path: "sensors", element: <Sensors /> },
      { path: "history", element: <History /> },
      { path: "service", element: <Service /> },
      { path: "settings", element: <Settings /> }
    ]
  }
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <RouterProvider router={router} />
    </ErrorBoundary>
  </React.StrictMode>
);
