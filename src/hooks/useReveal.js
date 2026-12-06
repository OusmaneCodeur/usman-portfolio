import { useEffect } from "react";

// Ajoute la classe "visible" aux éléments ".reveal" lorsqu'ils entrent dans le viewport.
export default function useReveal(refreshKey = 0) {
  useEffect(() => {
    const observer = typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
    const observeRevealElements = (node) => {
      if (!(node instanceof Element)) return;
      const elements = [
        ...(node.matches(".reveal") ? [node] : []),
        ...node.querySelectorAll(".reveal"),
      ];
      elements.forEach((element) => {
        if (observer) observer.observe(element);
        else element.classList.add("visible");
      });
    };

    observeRevealElements(document.documentElement);
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach(observeRevealElements));
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer?.disconnect();
      mutations.disconnect();
    };
  }, [refreshKey]);
}
