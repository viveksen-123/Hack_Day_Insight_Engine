import React from 'react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip,
  BarChart,
  Bar,
  Legend
} from 'recharts';

interface Note {
  type: string;
  createdAt: any;
}

interface DashboardChartsProps {
  notes: Note[];
}

export default function DashboardCharts({ notes }: DashboardChartsProps) {
  // Process Data for Pie Chart (Content Distribution)
  const typeCounts = notes.reduce((acc: any, note) => {
    acc[note.type] = (acc[note.type] || 0) + 1;
    return acc;
  }, {});

  const pieData = Object.keys(typeCounts).map(type => ({
    name: type.toUpperCase(),
    value: typeCounts[type]
  }));

  if (pieData.length === 0) {
    pieData.push({ name: 'No Data', value: 1 });
  }

  // Process Data for Area Chart (Learning Activity - mock timeline based on notes if no real logs)
  // Just show count of notes per day for the last 7 days
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.toISOString().split('T')[0];
  }).reverse();

  const areaData = last7Days.map(date => {
    const count = notes.filter(n => {
      const noteDate = n.createdAt?.toDate ? n.createdAt.toDate().toISOString().split('T')[0] : null;
      return noteDate === date;
    }).length;
    return { date: date.split('-').slice(1).join('/'), count };
  });

  const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444'];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
      {/* Learning Trend */}
      <div className="neon-card bg-white p-6 rounded-2xl border border-border-theme shadow-card">
        <h4 className="text-sm font-bold text-text-main mb-6 flex items-center gap-2">
           <div className="w-1.5 h-4 bg-accent rounded-full" />
           Knowledge Acquisition Trend
        </h4>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={areaData}>
              <defs>
                <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#4F46E5" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <XAxis 
                dataKey="date" 
                axisLine={false} 
                tickLine={false} 
                tick={{fontSize: 10, fill: 'var(--text-muted)', fontWeight: 'bold'}}
              />
              <Tooltip 
                contentStyle={{ 
                  borderRadius: '16px', 
                  border: '1px solid var(--border-theme)', 
                  boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                  backgroundColor: 'var(--bg-site)',
                  color: 'var(--text-main)'
                }}
                labelStyle={{ fontWeight: 'bold', color: 'var(--accent)' }}
              />
              <Area 
                type="monotone" 
                dataKey="count" 
                stroke="#4F46E5" 
                strokeWidth={2}
                fillOpacity={1} 
                fill="url(#colorCount)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Content Distribution */}
      <div className="neon-card bg-white p-6 rounded-2xl border border-border-theme shadow-card">
        <h4 className="text-sm font-bold text-text-main mb-6 flex items-center gap-2">
           <div className="w-1.5 h-4 bg-success rounded-full" />
           Memory Composition
        </h4>
        <div className="h-48 w-full flex items-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                innerRadius={60}
                outerRadius={80}
                paddingAngle={5}
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ 
                  borderRadius: '16px', 
                  border: '1px solid var(--border-theme)', 
                  boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                  backgroundColor: 'var(--bg-site)',
                  color: 'var(--text-main)'
                }}
              />
              <Legend verticalAlign="middle" align="right" layout="vertical" iconType="circle" />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
