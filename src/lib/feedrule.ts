/** A feed's update rule as listed in the Chainlink feed directory, e.g. "a 0.5% move or once a day". */
export function updateRule(deviation: number, heartbeat: number): string {
  const every =
    heartbeat === 86400 ? "once a day" : heartbeat % 3600 === 0 ? `every ${heartbeat / 3600} h` : `every ${heartbeat} s`;
  return `a ${deviation}% move or ${every}`;
}
