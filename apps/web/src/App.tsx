import { Checks } from './components/Checks';
import { Download } from './components/Download';
import { Features } from './components/Features';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Problem } from './components/Problem';
import { ProofTeaser } from './components/ProofTeaser';
import { Rules } from './components/Rules';

export function App() {
  return (
    <>
      <Header page="home" />
      <main>
        <Hero />
        <Features />
        <Problem />
        <Rules />
        <Checks />
        <ProofTeaser />
        <Download />
      </main>
      <Footer />
    </>
  );
}
