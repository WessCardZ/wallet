import { initializeApp } from "firebase/app";
import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    signOut as firebaseSignOut
} from "firebase/auth";
import {
    doc,
    getDoc,
    initializeFirestore,
    setDoc
} from "firebase/firestore";
import { mesIdDe } from "./lib/datas";

/* =========================
   CONFIG INICIAL
========================= */

const firebaseConfig = {
    apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
    authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
    storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.REACT_APP_FIREBASE_APP_ID,
    measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID,
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();

// `ignoreUndefinedProperties`: um campo opcional vazio (ex.: descrição) não
// pode derrubar a gravação inteira com "Unsupported field value: undefined".
export const db = initializeFirestore(app, { ignoreUndefinedProperties: true });

export const signOut = () => firebaseSignOut(auth);

export {
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    onAuthStateChanged
};

/* =========================
   CONFIGURAÇÃO DO USUÁRIO
   users/{uid}/config/data

   As funções abaixo LANÇAM o erro (antes engoliam e devolviam null).
   Motivo: "falha de rede" virava "usuário sem configuração" e o app mandava
   a pessoa refazer a configuração, sobrescrevendo a que já existia.
========================= */

const refConfig = (uid) => doc(db, "users", uid, "config", "data");

export const salvarConfig = async (uid, config) => {
    // merge: salvar PJ não apaga mais o salário CLT (e vice-versa).
    await setDoc(refConfig(uid), config, { merge: true });
};

export const carregarConfig = async (uid) => {
    const snap = await getDoc(refConfig(uid));
    return snap.exists() ? snap.data() : null;
};

/* =========================
   WALLET (UM DOCUMENTO POR MÊS)
   wallets/{uid}/meses/{AAAA-MM}
========================= */

const refMes = (uid, mesId) => doc(db, "wallets", uid, "meses", mesId);

export const carregarWalletPorMesId = async (uid, mesId) => {
    const snap = await getDoc(refMes(uid, mesId));
    return snap.exists() ? snap.data() : null;
};

export const salvarWalletPorMesId = async (uid, mesId, wallet) => {
    await setDoc(refMes(uid, mesId), wallet);
};

// Assinaturas antigas (mês 0-11 + ano), mantidas por compatibilidade.
export const salvarWallet = (
    uid,
    wallet,
    mesSelecionado = new Date().getMonth(),
    anoSelecionado = new Date().getFullYear()
) => salvarWalletPorMesId(uid, mesIdDe(anoSelecionado, mesSelecionado), wallet);

export const carregarWallet = (
    uid,
    mesSelecionado = new Date().getMonth(),
    anoSelecionado = new Date().getFullYear()
) => carregarWalletPorMesId(uid, mesIdDe(anoSelecionado, mesSelecionado));
