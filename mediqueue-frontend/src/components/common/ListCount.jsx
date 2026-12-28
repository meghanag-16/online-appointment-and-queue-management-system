/** "12 bills", or "Latest 200 of 4,120 bills" when the server sent only part of a long list. */
export default function ListCount({ shown, total, noun }) {
  return (
    <span className="muted text-sm">
      {total > shown
        ? `Latest ${shown.toLocaleString()} of ${total.toLocaleString()} ${noun}. Search or filter to find older ones.`
        : `${shown.toLocaleString()} ${noun}`}
    </span>
  )
}
