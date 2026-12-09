// Site-wide 404 fallback for any route not otherwise handled.

import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page-centered">
      <h1>Page not found</h1>
      <p>The page you're looking for doesn't exist.</p>
      <Link className="btn btn-primary" href="/">
        Back to home
      </Link>
    </main>
  );
}
