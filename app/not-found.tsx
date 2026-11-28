import { getSettings } from "@/lib/sanity/client";
import NavbarAlt from "@/components/navbaralt";
import Footer from "@/components/footer";
import NotFoundContent from "@/components/not-found-content";

export const metadata = {
  title: "404: Page Not Found",
  robots: {
    index: false,
    follow: false
  }
};

export default async function NotFound() {
  const settings = await getSettings();

  return (
    <>
      <NavbarAlt {...settings} />
      <main id="main-content">
        <NotFoundContent />
      </main>
      <Footer {...settings} />
    </>
  );
}
