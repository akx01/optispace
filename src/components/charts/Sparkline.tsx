export default function Sparkline({
  values,
  width = 120,
  height = 28,
  stroke = "#2563eb",
  fill = "rgba(37,99,235,0.12)"
}: {
  values: number[];
  width?: number;
  height?: number;
  stroke?: string;
  fill?: string;
}) {
  if (!values || values.length === 0) {
    return <div style={{ width, height }} />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stepX = width / (values.length - 1 || 1);

  const pts = values.map((v, i) => {
    const x = i * stepX;
    const y = height - ((v - min) / range) * height;
    return `${x},${y}`;
  });

  const path = `M ${pts.join(" L ")}`;
  const area = `M 0,${height} L ${pts.join(" L ")} L ${width},${height} Z`;

  return (
    <svg width={width} height={height}>
      <path d={area} fill={fill} stroke="none" />
      <path d={path} stroke={stroke} strokeWidth="2" fill="none" />
    </svg>
  );
}
