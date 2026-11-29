import java.util.*;
// EXPECT: compile error
public class E15NoMethod {
    static void f() { String s = ""; s.foo(); }
    public static void main(String[] args) { }
}
