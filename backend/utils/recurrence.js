const RECURRENCE_TYPES = new Set(["Daily", "Weekly", "Monthly", "Custom"]);
const CUSTOM_UNITS = new Set(["days", "weeks", "months"]);
const RECURRENCE_FIELDS = new Set(["enabled", "type", "interval", "unit"]);
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const createUtcDate = (year, month, day) => {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month, day);
  return date;
};

const parseDate = (value) => {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) {
      throw new RangeError("A valid date is required.");
    }

    return {
      year: value.getUTCFullYear(),
      month: value.getUTCMonth(),
      day: value.getUTCDate(),
    };
  }

  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError("Date must be a valid Date or date string.");
  }

  const dateString = value.trim();
  const dateOnlyMatch = dateString.match(DATE_ONLY_PATTERN);

  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    const parsedDate = createUtcDate(
      Number(year),
      Number(month) - 1,
      Number(day),
    );

    if (
      parsedDate.getUTCFullYear() !== Number(year) ||
      parsedDate.getUTCMonth() !== Number(month) - 1 ||
      parsedDate.getUTCDate() !== Number(day)
    ) {
      throw new RangeError("A valid date is required.");
    }

    return {
      year: parsedDate.getUTCFullYear(),
      month: parsedDate.getUTCMonth(),
      day: parsedDate.getUTCDate(),
    };
  }

  const parsedDate = new Date(dateString);
  if (!Number.isFinite(parsedDate.getTime())) {
    throw new RangeError("A valid date is required.");
  }

  return {
    year: parsedDate.getUTCFullYear(),
    month: parsedDate.getUTCMonth(),
    day: parsedDate.getUTCDate(),
  };
};

const normalizeRecurrenceConfiguration = (recurrence) => {
  if (recurrence === "None") return "None";
  if (
    !recurrence ||
    typeof recurrence !== "object" ||
    Array.isArray(recurrence)
  ) {
    throw new TypeError("A recurrence configuration is required.");
  }

  if (Object.keys(recurrence).some((field) => !RECURRENCE_FIELDS.has(field))) {
    throw new TypeError("Unsupported recurrence configuration field.");
  }

  if (
    Object.prototype.hasOwnProperty.call(recurrence, "enabled") &&
    typeof recurrence.enabled !== "boolean"
  ) {
    throw new TypeError("Recurrence enabled must be a boolean.");
  }

  if (recurrence.enabled === false || recurrence.type === "None") return "None";

  if (!RECURRENCE_TYPES.has(recurrence.type)) {
    throw new TypeError("Invalid recurrence type.");
  }

  if (recurrence.type === "Custom" && !CUSTOM_UNITS.has(recurrence.unit)) {
    throw new TypeError(
      "Custom recurrence unit must be days, weeks, or months.",
    );
  }

  const interval =
    recurrence.interval === undefined
      ? recurrence.type === "Custom"
        ? null
        : 1
      : recurrence.interval;

  if (!Number.isInteger(interval) || interval <= 0) {
    throw new RangeError("Recurrence interval must be a positive integer.");
  }

  return {
    type: recurrence.type,
    unit:
      recurrence.type === "Custom"
        ? recurrence.unit
        : recurrence.type === "Daily"
          ? "days"
          : recurrence.type === "Weekly"
            ? "weeks"
            : "months",
    interval,
  };
};

const validateRecurrenceConfiguration = (recurrence) => {
  const normalized = normalizeRecurrenceConfiguration(recurrence);
  return normalized === "None" ? null : normalized;
};

const addMonths = ({ year, month, day }, interval, anchorDay) => {
  const targetMonthIndex = year * 12 + month + interval;
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = targetMonthIndex - targetYear * 12;
  const lastDayOfTargetMonth = createUtcDate(
    targetYear,
    targetMonth + 1,
    0,
  ).getUTCDate();

  return createUtcDate(
    targetYear,
    targetMonth,
    Math.min(anchorDay, lastDayOfTargetMonth),
  );
};

const calculateNextOccurrence = (date, recurrence, anchorDay) => {
  const calendarDate = parseDate(date);
  const normalizedRecurrence = normalizeRecurrenceConfiguration(recurrence);
  if (normalizedRecurrence === "None") return null;

  let nextDate;

  if (normalizedRecurrence.unit === "months") {
    const monthlyAnchorDay =
      anchorDay === undefined ? calendarDate.day : anchorDay;
    if (
      !Number.isInteger(monthlyAnchorDay) ||
      monthlyAnchorDay < 1 ||
      monthlyAnchorDay > 31
    ) {
      throw new RangeError(
        "Monthly recurrence anchor day must be an integer from 1 to 31.",
      );
    }
    nextDate = addMonths(
      calendarDate,
      normalizedRecurrence.interval,
      monthlyAnchorDay,
    );
  } else {
    const daysToAdd =
      normalizedRecurrence.interval *
      (normalizedRecurrence.unit === "weeks" ? 7 : 1);
    nextDate = createUtcDate(
      calendarDate.year,
      calendarDate.month,
      calendarDate.day + daysToAdd,
    );
  }

  if (!Number.isFinite(nextDate.getTime())) {
    throw new RangeError(
      "The calculated date is outside the supported date range.",
    );
  }

  return nextDate;
};

module.exports = {
  calculateNextOccurrence,
  normalizeRecurrenceConfiguration,
  validateRecurrenceConfiguration,
};
