import Accordion from './Accordion';
import { Reveal } from './motion';

/* Two-column FAQ on navy: 60px padding, 40px under the heading, 60px column gap */
export default function Faq({ left, right }) {
  return (
    <section className="bg-navy py-[60px] text-white">
      <div className="wrap">
        <Reveal><h2 className="h-sec mb-10 text-white">Common Questions</h2></Reveal>
        <Reveal className="grid gap-x-[60px] lg:grid-cols-2">
          <Accordion dark items={left} />
          <Accordion dark items={right} defaultOpen={-1} />
        </Reveal>
      </div>
    </section>
  );
}
