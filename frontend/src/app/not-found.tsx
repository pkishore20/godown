import Link from "next/link";

export default function NotFound() {
    return (
        <div className="splash">
            <h1>No such page</h1>
            <Link className="button primary" href="/home">
                Go home
            </Link>
        </div>
    );
}
