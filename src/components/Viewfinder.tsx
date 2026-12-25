export default function Viewfinder() {
  return (
    <div className="viewfinder" aria-hidden="true">
      <span className="viewfinder-corner viewfinder-corner--tl" />
      <span className="viewfinder-corner viewfinder-corner--tr" />
      <span className="viewfinder-corner viewfinder-corner--bl" />
      <span className="viewfinder-corner viewfinder-corner--br" />
    </div>
  )
}
