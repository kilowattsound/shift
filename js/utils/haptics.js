export class HapticUtils {
  static tap() {
    if (navigator.vibrate) navigator.vibrate(10);
  }

  static lightSelection() {
    if (navigator.vibrate) navigator.vibrate(5);
  }

  static success() {
    if (navigator.vibrate) navigator.vibrate(15);
  }

  static deleteFeedback() {
    if (navigator.vibrate) navigator.vibrate([50, 30, 50]);
  }
}
