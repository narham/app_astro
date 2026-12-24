const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function isValidTrainingTimeRange(startTime: string, endTime: string) {
  return TIME_PATTERN.test(startTime) && TIME_PATTERN.test(endTime) && startTime < endTime;
}
