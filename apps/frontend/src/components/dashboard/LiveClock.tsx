import { useState, useEffect } from 'react';
import { Calendar, Clock } from 'lucide-react';

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function getCurrentDateTime() {
  const now = new Date();
  return {
    date: `${DAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`,
    time: `${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}.${String(now.getSeconds()).padStart(2, '0')}`,
  };
}

export function LiveClock() {
  const [currentTime, setCurrentTime] = useState(getCurrentDateTime);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(getCurrentDateTime()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-4 text-xs text-white/90">
      <span className="flex items-center gap-1.5">
        <Calendar className="w-3.5 h-3.5" />
        {currentTime.date}
      </span>
      <span className="flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5" />
        {currentTime.time}
      </span>
    </div>
  );
}
