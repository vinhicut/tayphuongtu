import { useEffect } from 'react';
import { pageRegions } from './content';
import { mainSections } from './mainSections';
import { legacyScripts } from './legacyScripts';
import './styles.css';

function HtmlRegion({ html }) {
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

function useLegacyInteractions() {
  useEffect(() => {
    if (window.__tayPhuongTuLegacyLoaded) return undefined;

    const scripts = legacyScripts.map((source) => {
      const script = document.createElement('script');
      script.type = 'text/javascript';
      // React mounts the page inside #root, so adapt the legacy route lookup
      // that previously expected <main> to be a direct child of <body>.
      script.text = source.replace("document.querySelector('body > main')", "document.querySelector('#root main')");
      document.body.appendChild(script);
      return script;
    });

    window.__tayPhuongTuLegacyLoaded = true;
    return () => scripts.forEach((script) => script.remove());
  }, []);
}

function HeaderSection() {
  return <HtmlRegion html={pageRegions.header} />;
}

function PhapMonSection() {
  return <HtmlRegion html={mainSections['phap-mon']} />;
}

function KhamPhaSection() {
  return <HtmlRegion html={mainSections['kham-pha']} />;
}

function TamBaoSection() {
  return <HtmlRegion html={mainSections['tro-ve-tam-bao']} />;
}

function ThucHanhSection() {
  return <HtmlRegion html={mainSections['thuc-hanh']} />;
}

function KhoaTuOnlineSection() {
  return <HtmlRegion html={mainSections['khoa-tu-online']} />;
}

function CungThoSection() {
  return <HtmlRegion html={mainSections['dien-tho']} />;
}

function HanhThienSection() {
  return <HtmlRegion html={mainSections['hanh-thien']} />;
}

function VuonTueGiacSection() {
  return <HtmlRegion html={mainSections['vuon-tue-giac']} />;
}

function DongHanhSection() {
  return <HtmlRegion html={mainSections['dong-hanh-tay-phuong-tu']} />;
}

function PhapMonGroup() {
  return <PhapMonSection />;
}

function HocPhapGroup() {
  return (
    <>
      <KhamPhaSection />
      <TamBaoSection />
    </>
  );
}

function KhongGianTuTapGroup() {
  return (
    <>
      <ThucHanhSection />
      <KhoaTuOnlineSection />
    </>
  );
}

function CungThoGroup() {
  return <CungThoSection />;
}

function VuonTueGiacGroup() {
  return (
    <>
      <HanhThienSection />
      <VuonTueGiacSection />
    </>
  );
}

function DongHanhGroup() {
  return <DongHanhSection />;
}

function MainSections() {
  return (
    <main>
      <PhapMonGroup />
      <HocPhapGroup />
      <KhongGianTuTapGroup />
      <CungThoGroup />
      <VuonTueGiacGroup />
      <DongHanhGroup />
    </main>
  );
}

function IntroductionSection() {
  return <HtmlRegion html={pageRegions.intro} />;
}

function SupportDialog() {
  return <HtmlRegion html={pageRegions.dialog} />;
}

function FooterSection() {
  return <HtmlRegion html={pageRegions.footer} />;
}

function GlobalModal() {
  return <HtmlRegion html={pageRegions.modal} />;
}

export default function App() {
  useLegacyInteractions();

  return (
    <>
      <HeaderSection />
      <MainSections />
      <IntroductionSection />
      <SupportDialog />
      <FooterSection />
      <GlobalModal />
    </>
  );
}
