import React from "react";
import ReactDOM from "react-dom/client";
import "leaflet/dist/leaflet.css";
import App from "./App.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    
      <div className="dark text-foreground bg-background h-screen flex flex-col overflow-hidden">
        <App />
      </div>
    
  </React.StrictMode>
);
