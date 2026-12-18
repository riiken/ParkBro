import Link from 'next/link';
import { ArrowRightIcon } from '../components/icons';

const STEPS = [
  {
    title: 'Search',
    text: 'Tell us where and when. You see spots nearby with their real availability and the full price.',
  },
  {
    title: 'Book and pay',
    text: 'Your spot is held while you pay. Exact address and directions arrive once it is confirmed.',
  },
  {
    title: 'Get in',
    text: 'Your access code or pass appears when the booking starts. Show it, park, and go.',
  },
] as const;

const SAFETY = [
  {
    title: 'Every listing is checked',
    text: 'Our team reviews each space and charger before anyone can book it.',
  },
  {
    title: 'Homes stay private',
    text: 'Until you book, you only see the area. The exact address is shared only with confirmed bookings.',
  },
  {
    title: 'Help if you can’t get in',
    text: 'If the space isn’t usable, the host has 15 minutes to sort it out, or you get a full refund.',
  },
] as const;

/** Landing (ux-architecture C-01): what ParkBro is, for drivers, EV owners and hosts, with one clear action. */
export default function HomePage() {
  return (
    <main className="landing">
      <section className="hero">
        <div className="hero-copy">
          <p className="kicker">Bengaluru pilot</p>
          <h1>Parking and home EV chargers, a few streets from where you’re going.</h1>
          <p className="lead">
            Book a driveway, a society space or someone’s wall charger by the hour, day, night or month. See
            the full price before you pay.
          </p>
          <div className="hero-actions">
            <Link href="/search" className="button large">
              Search near you
            </Link>
            <Link href="/host/listings/new" className="text-link large">
              List your space <ArrowRightIcon size={18} />
            </Link>
          </div>
        </div>

        <figure className="permit-sample" aria-label="Example of a booking pass">
          <figcaption className="permit-label">Example</figcaption>
          <div className="permit">
            <div className="permit-top">
              <span className="permit-p" aria-hidden="true">
                P
              </span>
              <div>
                <strong>Covered driveway</strong>
                <span>Koramangala 5th Block</span>
              </div>
            </div>
            <dl className="permit-rows">
              <div>
                <dt>When</dt>
                <dd>Today, 9:00 – 18:00</dd>
              </div>
              <div>
                <dt>Vehicle</dt>
                <dd>Sedan</dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd>₹360</dd>
              </div>
            </dl>
            <div className="permit-code">
              <span>Access code</span>
              <strong>482 916</strong>
            </div>
            <div className="permit-stripe" aria-hidden="true" />
          </div>
        </figure>
      </section>

      <section className="band" aria-labelledby="how">
        <div className="band-inner">
          <h2 id="how">How it works</h2>
          <ol className="steps">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="step">
                <span className="step-number" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="band" aria-labelledby="who">
        <div className="band-inner audiences">
          <div className="audience-list">
            <h2 id="who">Who it’s for</h2>
            <div className="audience">
              <h3>Drivers</h3>
              <p>Office days, airport runs, a night out, or a monthly spot near home.</p>
              <Link href="/search" className="text-link">
                Find parking <ArrowRightIcon size={16} />
              </Link>
            </div>
            <div className="audience">
              <h3>EV owners</h3>
              <p>Filter by connector, AC or DC and power. The parking bay is included while you charge.</p>
              <Link href="/search" className="text-link">
                Find a charger <ArrowRightIcon size={16} />
              </Link>
            </div>
          </div>
          <div className="host-panel">
            <p className="kicker">For hosts</p>
            <h3>Your empty driveway or charger can earn while you’re away.</h3>
            <p>
              You choose the hours and prices, and can approve each booking yourself. Payments and access
              codes are handled for you.
            </p>
            <Link href="/host/listings/new" className="button large on-dark">
              Start hosting
            </Link>
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="safety">
        <div className="band-inner">
          <h2 id="safety">How we keep it safe</h2>
          <ul className="safety">
            {SAFETY.map(({ title, text }) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band">
        <div className="band-inner">
          <div className="cta">
            <div>
              <h2>Ready when you are</h2>
              <p>Sign in with your mobile number. No passwords.</p>
            </div>
            <Link href="/sign-in" className="button large">
              Sign in or create an account
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
