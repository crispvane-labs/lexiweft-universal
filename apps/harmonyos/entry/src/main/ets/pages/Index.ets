import web_webview from '@ohos.web.webview';

/**
 * PlainPage Universal — HarmonyOS NEXT ArkUI + ArkWeb Container
 * Zero-PII scaffold hosting local rawfile/web-pwa Universal Snippet Vault.
 */
@Entry
@Component
struct Index {
  controller: web_webview.WebviewController = new web_webview.WebviewController();
  @State consentAccepted: boolean = false;

  build() {
    Column() {
      if (!this.consentAccepted) {
        Column({ space: 12 }) {
          Text('PlainPage Universal — Privacy & Local Safety Notice')
            .fontSize(20)
            .fontWeight(FontWeight.Bold)
          Text('Your snippets, reader profile, and safety lists stay locally on this device. Optional cloud AI calls require your explicit consent and API key in Settings.')
            .fontSize(14)
          Button('Continue to Universal Snippet Vault')
            .onClick(() => {
              this.consentAccepted = true;
            })
        }
        .padding(24)
        .width('100%')
        .height('100%')
      } else {
        Web({
          src: $rawfile('web-pwa/index.html'),
          controller: this.controller
        })
          .javaScriptAccess(true)
          .domStorageAccess(true)
          .fileAccess(false)
          .multiWindowAccess(false)
          .onLoadIntercept((event) => {
            const reqUrl: string = event?.data?.getRequestUrl ? event.data.getRequestUrl() : '';
            const lower: string = reqUrl.toLowerCase();
            const isLocalRawfile: boolean =
              lower.startsWith('resource://rawfile/') ||
              lower.startsWith('blob:') ||
              lower === 'about:blank';
            return !isLocalRawfile;
          })
          .width('100%')
          .height('100%')
      }
    }
    .width('100%')
    .height('100%')
  }
}
