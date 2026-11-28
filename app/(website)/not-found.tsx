import NotFoundContent from "@/components/not-found-content";

export const metadata = {
  title: "404: Page Not Found",
  robots: {
    index: false,
    follow: false
  }
};

export default function NotFound() {
  return <NotFoundContent />;
}
