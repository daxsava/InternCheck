export function moneyReportText(count: number): string {
  return count === 1 ? "1 student says they were asked to pay later" : `${count} students say they were asked to pay later`;
}
