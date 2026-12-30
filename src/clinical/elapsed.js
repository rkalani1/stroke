// One elapsed-time format (whole minutes, rounded down): "35 min", then "1 h 05 min", then days from 48 h
// ("2.1 d"). A duration, not a clock face: "0:00" reads as midnight.
export const formatElapsed = minutes => {
  const whole = Math.max(0, Math.floor(minutes));
  return whole < 60 ? `${whole} min` : whole < 2880 ? `${Math.floor(whole / 60)} h ${String(whole % 60).padStart(2, '0')} min` : `${(whole / 1440).toFixed(1)} d`;
};
