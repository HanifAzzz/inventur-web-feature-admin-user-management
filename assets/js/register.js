(function () {
  "use strict";

  const I = window.Inventur;

  I.ready(function () {
    const page = I.$(".register-page");
    if (!page) return;

    const form = I.$("form", page);
    const name = I.$('input[type="text"]', page);
    const email = I.$('input[type="email"]', page);
    const passwords = Array.from(page.querySelectorAll('input[type="password"]'));
    const submit = I.$(".register-submit", page);
    const google = I.$(".google-button", page);

    I.auth.redirectIfSignedIn();

    function setInvalid(input, invalid) {
      input.parentElement.style.borderColor = invalid ? "#ef4444" : "";
      input.parentElement.style.boxShadow = invalid ? "0 0 0 3px rgba(239,68,68,.10)" : "";
    }

    function togglePassword(input, icon) {
      const hidden = input.type === "password";
      input.type = hidden ? "text" : "password";
      icon.src = hidden ? "../../assets/img/icons/eye.svg" : "../../assets/img/icons/eye-off.svg";
    }

    passwords.forEach(function (password) {
      const eye = password.parentElement.querySelector("img");
      if (!eye) return;
      eye.style.cursor = "pointer";
      eye.addEventListener("click", function () {
        togglePassword(password, eye);
      });
    });

    function setBusy(button, busy) {
      if (!button) return;
      button.disabled = busy;
      button.style.opacity = busy ? ".72" : "";
      button.style.cursor = busy ? "wait" : "";
    }

    async function submitForm() {
      const password = passwords[0];
      const confirm = passwords[1];
      const nameInvalid = !name.value.trim();
      const emailInvalid = !email.value.includes("@");
      const passwordInvalid = password.value.trim().length < 4;
      const confirmInvalid = confirm.value !== password.value || !confirm.value;

      setInvalid(name, nameInvalid);
      setInvalid(email, emailInvalid);
      setInvalid(password, passwordInvalid);
      setInvalid(confirm, confirmInvalid);

      if (nameInvalid || emailInvalid || passwordInvalid || confirmInvalid) {
        I.toast("Complete all fields with matching passwords", "error");
        return;
      }

      setBusy(submit, true);
      try {
        await I.auth.signUpWithPassword(name.value.trim(), email.value.trim(), password.value);
        setBusy(submit, false);
      } catch (error) {
        setBusy(submit, false);
      }
    }

    if (submit) submit.addEventListener("click", submitForm);
    if (form) form.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        submitForm();
      }
    });
    if (google) google.addEventListener("click", async function () {
      setBusy(google, true);
      try {
        await I.auth.signInWithGoogle();
      } catch (error) {
        setBusy(google, false);
      }
    });
  });
})();
