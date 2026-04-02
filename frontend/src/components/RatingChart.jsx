import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div className="card px-3 py-2 text-sm shadow-lg">
        <p className="text-muted text-xs">{label}</p>
        <p className="font-bold text-gold">{payload[0].value}</p>
      </div>
    );
  }
  return null;
};

export default function RatingChart({ data, className = '' }) {
  if (!data?.length) {
    return (
      <div className={`flex items-center justify-center h-32 text-muted text-sm ${className}`}>
        No rating history yet
      </div>
    );
  }

  const chartData = data.map((entry, i) => ({
    index: i + 1,
    date: new Date(entry.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    rating: entry.rating,
  }));

  const minRating = Math.min(...chartData.map(d => d.rating)) - 50;
  const maxRating = Math.max(...chartData.map(d => d.rating)) + 50;

  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis
            dataKey="date"
            tick={{ fill: 'rgba(245,240,232,0.5)', fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
            interval="preserveStartEnd"
          />
          <YAxis
            domain={[minRating, maxRating]}
            tick={{ fill: 'rgba(245,240,232,0.5)', fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={45}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line
            type="monotone"
            dataKey="rating"
            stroke="#c9a227"
            strokeWidth={2}
            dot={{ fill: '#c9a227', r: 3, strokeWidth: 0 }}
            activeDot={{ r: 5, fill: '#c9a227' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
