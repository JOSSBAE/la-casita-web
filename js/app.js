  /* ====== CARRITO: envío opcional + dirección ====== */
  #casita-inicio .cas-envio-check{
    display:flex;align-items:center;gap:8px;
    padding:8px 10px;margin:8px 0;
    background:#241531;border:1px solid #4a2a5e;
    border-radius:8px;cursor:pointer;
    font-size:13px;font-weight:700;color:#fff;
  }
  #casita-inicio .cas-envio-check input{
    width:18px;height:18px;accent-color:#25d366;cursor:pointer;
  }
  #casita-inicio .cas-envio-check span{color:#fff;font-size:13px}

  #casita-inicio #cas-envio-extra{
    padding:10px;background:#1a1022;border:1px solid #3a2047;
    border-radius:8px;margin-top:6px;
  }
  #casita-inicio #cas-envio-extra input[type="text"]{
    width:100%;margin-bottom:6px;
    background:#241531;color:#fff;
    border:1px solid #4a2a5e;border-radius:8px;
    padding:10px 12px;font-family:inherit;font-size:13px;
    outline:none;transition:border-color .2s, box-shadow .2s;
  }
  #casita-inicio #cas-envio-extra input[type="text"]:focus{
    border-color:#25d366;
    box-shadow:0 0 0 3px #25d36622;
  }
  #casita-inicio #cas-envio-extra input[type="text"]::placeholder{
    color:#8a6f9c;
  }
