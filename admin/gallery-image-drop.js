(function registerGalleryImageDrop() {
  const { CMS, createClass, h } = window;
  const imageWidget = CMS?.getWidget("image");
  if (!imageWidget || !createClass || !h) return;

  const GalleryImageControl = createClass({
    getInitialState() {
      return { dragging: false, uploading: false, error: "" };
    },

    isValid() {
      return this.state.uploading
        ? { error: { message: "Wait for the image to finish uploading." } }
        : true;
    },

    handleDragOver(event) {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.stopPropagation();
      const disabled = this.props.isDisabled || this.state.uploading;
      event.dataTransfer.dropEffect = disabled ? "none" : "copy";
      if (!disabled && !this.state.dragging) this.setState({ dragging: true });
    },

    handleDragLeave(event) {
      if (!event.currentTarget.contains(event.relatedTarget)) this.setState({ dragging: false });
    },

    async handleDrop(event) {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.stopPropagation();
      this.setState({ dragging: false });
      if (this.props.isDisabled || this.state.uploading) return;

      const files = event.dataTransfer.files;
      if (files.length !== 1 || !/\.(png|jpe?g|webp|avif|gif)$/i.test(files[0].name)) {
        this.setState({ error: "Drop one PNG, JPEG, WebP, AVIF, or GIF image." });
        return;
      }

      this.setState({ uploading: true, error: "" });
      try {
        // Use Decap's normal media upload so the file is saved with the draft.
        const result = await this.props.onPersistMedia(files[0], { field: this.props.field });
        const path = result?.payload?.file?.path ?? result?.payload?.path;
        if (typeof path !== "string" || !/^\/?assets\//.test(path)) {
          this.setState({ error: "Image not added. Try dropping it again or use Choose an image." });
          return;
        }
        this.props.onChange(path.startsWith("/") ? path : `/${path}`);
      } catch {
        this.setState({ error: "Image not added. Try dropping it again or use Choose an image." });
      } finally {
        this.setState({ uploading: false });
      }
    },

    render() {
      const { dragging, uploading, error } = this.state;
      return h("div", {
        className: "gallery-image-drop",
        "data-dragging": dragging,
        onDragOver: this.handleDragOver,
        onDragLeave: this.handleDragLeave,
        onDrop: this.handleDrop
      },
      h("p", { role: "status" }, uploading ? "Adding image…" : "Drop an image here"),
      h(imageWidget.control, { ...this.props, isDisabled: this.props.isDisabled || uploading }),
      error && h("p", { role: "alert" }, error));
    }
  });

  CMS.registerWidget("gallery-image", GalleryImageControl, imageWidget.preview, imageWidget.schema);
})();
