import Link from "next/link";

export default function NotFound() {
  return (
    <div className="thanks">
      <p className="thanks__id">404</p>
      <h1 className="h-page">this trail goes nowhere.</h1>
      <p className="thanks__lede">The page you were looking for is not here. The leash is, though.</p>
      <Link href="/leash" className="btn btn--primary">
        See the leash
      </Link>
    </div>
  );
}
