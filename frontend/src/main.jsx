import React from "react";
import ReactDOM from "react-dom/client";
import "leaflet/dist/leaflet.css";
import App from "./App.jsx";
import "./index.css";
import Demo from "./demo/Demo";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <div className="dark h-screen flex flex-col overflow-hidden">
      {new URLSearchParams(location.search).has("demo") ? <Demo /> : <App />}
    </div>
  </React.StrictMode>,
);
