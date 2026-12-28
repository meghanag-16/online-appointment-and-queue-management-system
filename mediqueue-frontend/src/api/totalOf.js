/** How many rows match on the server, which may be more than the page of rows it sent. */
export function totalOf(res) {
  const total = Number(res.headers?.['x-total-count'])
  return Number.isFinite(total) && total > 0 ? total : res.data.length
}
