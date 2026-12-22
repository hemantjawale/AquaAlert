import React from "react";
import { Button, Card, CardBody, CardHeader, Chip, Slider, Switch } from "@heroui/react";
import { CloudRain, RefreshCw, Waves } from "lucide-react";

export default function StormControls({
  rainfall,
  onRainfallChange,
  highTide,
  onHighTideChange,
  weather,
  onSyncWeather,
  summary,
  loadingWeather,
}) {
  return (
    <Card className="bg-slate-900/90 border border-slate-700/80">
      <CardHeader className="flex justify-between items-center pb-1">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
          <CloudRain size={16} className="text-sky-400" />
          <span>Storm Simulator &amp; Open-Meteo</span>
        </div>
        <Button
          size="sm"
          variant="flat"
          color="primary"
          isLoading={loadingWeather}
          startContent={!loadingWeather && <RefreshCw size={13} />}
          onPress={onSyncWeather}
        >
          Live Sync
        </Button>
      </CardHeader>

      <CardBody className="gap-3 pt-2">
        {weather && (
          <div className="flex justify-between text-xs text-slate-400">
            <span>
              Open-Meteo:{" "}
              <strong className="text-slate-200">{weather.current_rain_mm_hr} mm/hr</strong> (6h peak:{" "}
              {weather.peak_next_6h_mm_hr} mm/hr)
            </span>
            <span>{weather.temperature_c}°C</span>
          </div>
        )}

        <Slider
          size="sm"
          step={5}
          minValue={0}
          maxValue={140}
          label="Simulated Rainfall"
          getValue={(v) => `${v} mm/hr`}
          value={rainfall}
          onChange={(val) => onRainfallChange(Array.isArray(val) ? val[0] : val)}
          color={rainfall >= 70 ? "danger" : rainfall >= 35 ? "warning" : "primary"}
        />

        <div className="flex gap-1.5 flex-wrap">
          {[
            { label: "Light (10)", val: 10 },
            { label: "Moderate (35)", val: 35 },
            { label: "Cloudburst (75)", val: 75 },
            { label: "Extreme (110)", val: 110 },
          ].map((p) => (
            <Button
              key={p.val}
              size="sm"
              variant={rainfall === p.val ? "solid" : "bordered"}
              color={rainfall === p.val ? "primary" : "default"}
              className="h-7 text-xs px-2.5"
              onPress={() => onRainfallChange(p.val)}
            >
              {p.label}
            </Button>
          ))}
        </div>

        <Switch
          size="sm"
          isSelected={highTide}
          onValueChange={onHighTideChange}
          color="primary"
        >
          <span className="flex items-center gap-1.5 text-xs text-slate-200">
            <Waves size={14} className="text-sky-400" />
            Vashi Creek High Tide (+4.5m backflow)
          </span>
        </Switch>

        {summary && (
          <div className="grid grid-cols-4 gap-1.5 pt-1">
            <Chip size="sm" variant="flat" color="success" className="w-full max-w-none justify-center font-bold">
              Low: {summary.Low}
            </Chip>
            <Chip size="sm" variant="flat" color="warning" className="w-full max-w-none justify-center font-bold">
              Med: {summary.Medium}
            </Chip>
            <Chip size="sm" variant="flat" className="w-full max-w-none justify-center font-bold bg-orange-500/20 text-orange-300">
              High: {summary.High}
            </Chip>
            <Chip size="sm" variant="flat" color="danger" className="w-full max-w-none justify-center font-bold">
              Sev: {summary.Severe}
            </Chip>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
