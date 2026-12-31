export const normalizeRecurrenceInterval = (value) => {
  const interval = Number(value);
  return Number.isInteger(interval) && interval > 0 ? interval : 1;
};
