/** Is the day the sale really happened (YYYY-MM-DD) in an earlier month than today? Then the bill, dated today, lands in a later GST return than the sale. */
export const inEarlierMonth = (saleDate: string, today: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(saleDate) && saleDate.slice(0, 7) < today.slice(0, 7);
