import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import NetworkView from "@/views/NetworkView.vue";
import { translate } from "@/i18n/messages";

const t = (key: string) => translate("en-US", key);

describe("NetworkView", () => {
  it("lists every read-only network page with its route title and description", () => {
    const wrapper = mount(NetworkView, {
      global: {
        plugins: [createPinia()],
        stubs: {
          RouterLink: {
            props: ["to"],
            template: '<a :data-to="to"><slot /></a>',
          },
        },
      },
    });

    const links = wrapper.findAll(".network-hub-link");
    expect(links.map((link) => link.attributes("data-to"))).toEqual([
      "/explore",
      "/governance",
      "/sccp",
      "/offline",
    ]);
    expect(links.map((link) => link.get(".network-hub-title").text())).toEqual([
      t("Explorer"),
      t("Governance"),
      t("SCCP Bridge"),
      t("Offline"),
    ]);
    expect(
      links.map((link) => link.get(".network-hub-description").text()),
    ).toEqual([
      t("Explorer QR and network status"),
      t("Read-only Parliament workspace"),
      t("Governed SCCP routes and committed cross-chain messages"),
      t("Offline evidence"),
    ]);
    expect(wrapper.find("button").exists()).toBe(false);
    wrapper.unmount();
  });
});
